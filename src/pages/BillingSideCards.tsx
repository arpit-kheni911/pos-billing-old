import { useNavigate } from 'react-router-dom';
import { FaUserCircle } from 'react-icons/fa';
import { BsGrid3X3GapFill } from 'react-icons/bs';
import { useAppSelector } from '../store/hooks';

interface BillingSideCardsProps {
  active: 'station' | 'user' | 'login' | 'password';
}

export function BillingSideCards({ active }: BillingSideCardsProps) {
  const navigate = useNavigate();
  const stationToken = useAppSelector((s) => s.auth.stationToken);

  const stationActive = active === 'station' || active === 'login';
  const userActive = active === 'user' || active === 'password';

  return (
    <div className="w-full">
      <div className="flex flex-row lg:flex-col items-center gap-3 lg:w-[280px]">
        <button
          type="button"
          onClick={() => navigate('/login-billing-station')}
          className={`w-full h-14 lg:h-16 rounded-xl px-3 lg:px-5 flex items-center justify-center lg:justify-start gap-3 transition-all duration-300
            ${
              stationActive
                ? 'bg-[#7B1125] text-white shadow-2xl'
                : 'bg-white border border-gray-200 text-gray-700 shadow-lg hover:shadow-xl hover:-translate-y-1'
            }`}
        >
          <div className="flex items-center gap-3">
            <BsGrid3X3GapFill size={18} />
            <span className="hidden lg:inline text-sm lg:text-base font-semibold">
              Station
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            if (stationToken) navigate('/billing-user-login');
            else navigate('/login-billing-station');
          }}
          className={`w-full h-14 lg:h-16 rounded-xl px-4 lg:px-5 flex items-center justify-center lg:justify-start gap-3 transition-all duration-300
            ${
              userActive
                ? 'bg-[#7B1125] text-white shadow-2xl'
                : 'bg-white border border-gray-200 text-gray-700 shadow-lg hover:shadow-xl hover:-translate-y-1'
            }`}
        >
          <div className="flex items-center gap-3">
            <FaUserCircle size={20} />
            <span className="hidden lg:inline text-sm lg:text-base font-semibold">
              Billing user
            </span>
          </div>
        </button>
      </div>
    </div>
  );
}
