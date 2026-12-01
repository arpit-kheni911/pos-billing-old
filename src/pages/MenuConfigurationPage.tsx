import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Button } from '../components/button/Button';
import toast from 'react-hot-toast';
import { OPERATIONS_BASE, sectionPath } from '../utils/sectionPath';

type MenuConfigCard = {
  name: string;
  path?: string;
  comingSoon?: boolean;
};

const MenuConfigurationPage: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const cards = useMemo<MenuConfigCard[]>(
    () => [
      {
        name: 'Items Management',
        path: sectionPath(pathname, 'menu-configuration/items'),
      },
      {
        name: 'Order Preferences Management',
        comingSoon: true,
      },
      {
        name: 'Area Management',
        path: sectionPath(pathname, 'menu-configuration/areas'),
      },
    ],
    [pathname],
  );

  return (
    <div className="bg-white min-h-[calc(100vh-124px)]">
      <div className="px-4 md:px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-3">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">Menu Configuration</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(OPERATIONS_BASE)}
          leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
          className="cursor-pointer"
        >
          Back
        </Button>
      </div>

      <div className="p-4 md:p-6 bg-[#F7F7F8] min-h-[calc(100vh-180px)]">
        <div className="flex flex-wrap gap-3">
          {cards.map((card) => (
            <button
              key={card.name}
              type="button"
              onClick={() => {
                if (card.path) {
                  navigate(card.path);
                  return;
                }
                if (card.comingSoon) {
                  toast('Order Preferences Management is coming soon.', { icon: 'ℹ️' });
                }
              }}
              className="w-full sm:w-[220px] h-[100px] sm:h-[110px] rounded-xl bg-[#F5F5F7] border border-gray-200/80 flex items-center justify-center cursor-pointer transition-all duration-300 hover:shadow-md hover:-translate-y-1 hover:bg-white"
            >
              <p className="px-4 text-center text-sm font-semibold text-[#1F2A44] leading-snug">
                {card.name}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MenuConfigurationPage;
