import React from "react";
import { useNavigate } from "react-router-dom";
import { FaEnvelope } from "react-icons/fa";
import {
  ClipboardList,
  ShoppingCart,
  Receipt,
  Users,
  TrendingUp,
  CreditCard,
  ArrowUpRight,
  PlusCircle,
  Package,
  Bell,
  Table,
  RefreshCw,
  HelpCircle,
  Eye,
  Clock,
  User,
  MessageSquare,
  Truck,
  Monitor,
  LayoutDashboard,
  Printer,
  FileText,
  Percent,
  Tag,
  Settings,
  ToggleRight,
  Sliders,
} from "lucide-react";

const OperationsPage: React.FC = () => {
  const navigate = useNavigate();

  const operations = [
    {
      name: "Orders",
      icon: <ClipboardList className="w-5 h-5" />,
      path: "/operations/orders",
    },
    {
      name: "Online Orders",
      icon: <ShoppingCart className="w-5 h-5" />,
    },
    {
      name: "KOTs",
      icon: <Receipt className="w-5 h-5" />,
      path: "/operations/kots",
    },
    {
      name: "Customers",
      icon: <Users className="w-5 h-5" />,
    },
    {
      name: "Cash Flow",
      icon: <TrendingUp className="w-5 h-5" />,
    },
    {
      name: "Expense",
      icon: <CreditCard className="w-5 h-5" />,
    },
    {
      name: "Withdrawal",
      icon: <ArrowUpRight className="w-5 h-5" />,
    },
    {
      name: "Cash Top-Up",
      icon: <PlusCircle className="w-5 h-5" />,
    },
    {
      name: "Inventory",
      icon: <Package className="w-5 h-5" />,
    },
    {
      name: "Alerts",
      icon: <Bell className="w-5 h-5" />,
    },
    {
      name: "Table",
      icon: <Table className="w-5 h-5" />,
    },
    {
      name: "Manual Sync",
      icon: <RefreshCw className="w-5 h-5" />,
    },
    {
      name: "Help",
      icon: <HelpCircle className="w-5 h-5" />,
    },
    {
      name: "Live View",
      icon: <Eye className="w-5 h-5" />,
      path: "/operations/live-view",
    },
    {
      name: "Due Payment",
      icon: <Clock className="w-5 h-5" />,
    },
    {
      name: "Billing User Profile",
      icon: <User className="w-5 h-5" />,
    },
    {
      name: "Feedback",
      icon: <MessageSquare className="w-5 h-5" />,
    },
    {
      name: "Delivery Boys",
      icon: <Truck className="w-5 h-5" />,
    },
    {
      name: "LED Display",
      icon: <Monitor className="w-5 h-5" />,
    },
    {
      name: "Dual Screen",
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
  ];

  type ConfigurationItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
};

const configurations: ConfigurationItem[] = [
  {
    name: "Menu",
    icon: <FileText className="w-5 h-5" />,
    path: "/operations/menu-configuration",
  },
  {
    name: "Bill / KOT Print",
    icon: <Printer className="w-5 h-5" />,
    path: "/operations/printers",
  },
  {
    name: "Tax",
    icon: <Percent className="w-5 h-5" />,
  },
  {
    name: "Discount",
    icon: <Tag className="w-5 h-5" />,
  },
  {
    name: "Billing Screen",
    icon: <Monitor className="w-5 h-5" />,
  },
  {
    name: "Settings",
    icon: <Settings className="w-5 h-5" />,
    path: "/operations/settings",
  },
  {
    name: "Menu Item On Off",
    icon: <ToggleRight className="w-5 h-5" />,
    path: "/operations/item-on-off",
  },
  {
    name: "Service Renewal",
    icon: <RefreshCw className="w-5 h-5" />,
  },
  {
    name: "Custom Order Status",
    icon: <Sliders className="w-5 h-5" />,
  },
];

  return (
    <div className="bg-white p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 border-b border-gray-200 pb-4">
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              Operations
            </h1>
            <p className="mt-1 text-sm text-gray-500">Version: 120.0.1</p>
          </div>

          <div className="text-left md:text-center">
            <h2 className="text-base md:text-lg font-semibold text-gray-800">
              Client
            </h2>
            <p className="text-sm md:text-base text-gray-600">
              Billing Station
            </p>
          </div>

          <div className="text-left md:text-right">
            <h2 className="text-base md:text-lg font-semibold text-gray-800">
              Send a Mail
            </h2>

            <a
              href="mailto:support@petpooja.com"
              className="flex items-center gap-2 text-blue-600 hover:underline md:justify-end"
            >
              <FaEnvelope />
              <span className="break-all">info.webappnova@gmail.com</span>
            </a>
          </div>
        </div>
      </div>

      {/* Operations Grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7">
        {operations.map((item, index) => (
          <div
            key={index}
            onClick={() => {
              if (item.path) {
                navigate(item.path);
              }
            }}
            className="h-[90px] sm:h-[100px] md:h-[110px] rounded-xl bg-[#F5F5F7] flex flex-col items-center justify-center cursor-pointer transition-all duration-300 hover:shadow-md hover:-translate-y-1"
          >
            <div className="mb-2 flex h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 items-center justify-center rounded-full bg-[#E8DDE2] text-[#7B1125]">
              {item.icon}
            </div>

            <p className="px-1 text-center text-[11px] sm:text-xs md:text-sm font-medium text-[#1F2A44] leading-tight">
              {item.name}
            </p>
          </div>
        ))}
      </div>

      {/* Configuration Section */}
      <div className="mt-8">
        <div className="mb-4">
          <h2 className="text-base md:text-lg font-semibold text-gray-800">
            Set the configuration for your restaurant
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
  {configurations.map((item, idx) => (
    <div
      key={idx}
      onClick={() => {
        if (item.path) {
          navigate(item.path);
        }
      }}
      className="h-[85px] sm:h-[95px] md:h-[100px] rounded-xl bg-[#F5F5F7] flex flex-col items-center justify-center cursor-pointer transition-all duration-300 hover:shadow-md hover:-translate-y-1"
    >
      <div className="mb-2 flex h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 items-center justify-center rounded-full bg-[#E8DDE2] text-[#7B1125]">
        {item.icon}
      </div>

      <p className="px-1 text-center text-[10px] sm:text-xs font-medium text-[#1F2A44] leading-tight">
        {item.name}
      </p>
    </div>
  ))}
</div>
      </div>
    </div>
  );
};

export default OperationsPage;