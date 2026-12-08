import { useState, useMemo } from 'react';
import {
  ChevronRight,
  Search,
  Monitor,
  Percent,
  Link2,
  Printer,
  User,
  Clock,
  Lock,
  X,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppSelector } from '../store/hooks';
import {
  IDLE_TIMEOUT_OPTIONS,
  useIdleTimeoutPreference,
} from '../hooks/useIdleLock';
import { useBillingTwoFactor } from '../hooks/useBillingTwoFactor';

export function SettingsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const hasPasscode = useAppSelector((s) => s.auth.user?.has_passcode);
  const user = useAppSelector((s) => s.auth.user);
  const isMainBillingUser = user?.role_short_name === 'billing_manager';
  const { settings: twoFactorSettings, toggle: toggleTwoFactor } = useBillingTwoFactor();
  const { minutes, setIdleTimeout } = useIdleTimeoutPreference();

  // List of settings configuration items (static visual cards)
  const settingsItems = [
    {
      id: 'screen_lock',
      section: 'billing',
      title: 'Screen lock',
      description: 'Lock the station after inactivity and ask for the 4-digit passcode.',
      icon: <Lock className="w-5 h-5 text-[#7B1125]" />,
    },
    {
      id: 'display',
      section: 'billing',
      title: 'Display',
      description: 'Customise what appears on the billing screen.',
      icon: <Monitor className="w-5 h-5 text-[#7B1125]" />,
    },
    {
      id: 'calculations',
      section: 'billing',
      title: 'Calculations',
      description: 'Configure service charges and rounding rules.',
      icon: <Percent className="w-5 h-5 text-[#7B1125]" />,
    },
    {
      id: 'linked_services',
      section: 'billing',
      title: 'Linked Services',
      description: 'Set how add-ons services work with your POS system.',
      icon: <Link2 className="w-5 h-5 text-[#7B1125]" />,
    },
    {
      id: 'print',
      section: 'billing',
      title: 'Print',
      description: 'Manage printing rules for Bill and KOT.',
      icon: <Printer className="w-5 h-5 text-[#7B1125]" />,
    },
    {
      id: 'customer',
      section: 'billing',
      title: 'Customer',
      description: 'Configure phone validation and dues.',
      icon: <User className="w-5 h-5 text-[#7B1125]" />,
    },
    ...(isMainBillingUser
      ? [{
          id: 'two-factor-reason',
          section: 'billing',
          title: '2FA Reason',
          description: 'Require the outlet PIN and a reason when cancelling bills or applying discounts.',
          icon: <ShieldCheck className="w-5 h-5 text-[#7B1125]" />,
        }]
      : []),
    {
      id: 'online_order',
      section: 'online',
      title: 'Online/Advance Order Configuration',
      description: 'Control auto-accept, timings, and cancellations.',
      icon: <Clock className="w-5 h-5 text-[#7B1125]" />,
    },
  ];

  // Filtering cards based on search query
  const filteredSettings = useMemo(() => {
    if (!searchQuery.trim()) return settingsItems;
    return settingsItems.filter(
      (item) =>
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  const billingSectionItems = filteredSettings.filter((item) => item.section === 'billing');
  const onlineSectionItems = filteredSettings.filter((item) => item.section === 'online');

  return (
    <div className="flex flex-col gap-5 w-full select-none">
      {/* Header Row matched to TableViewHeader structure */}
      <div className="flex flex-col gap-2.5 min-[480px]:flex-row min-[480px]:items-center min-[480px]:justify-between w-full">
        <h1 className="text-lg min-[480px]:text-xl md:text-2xl font-bold text-gray-900 tracking-tight">
          Outlet Settings
        </h1>

        {/* Search settings bar */}
        <div className="relative w-full min-[480px]:w-[240px] sm:w-[280px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search settings..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-7 pr-9 border border-gray-200 rounded-lg text-[11.5px] text-gray-700 bg-white hover:bg-gray-50/50 focus:bg-white shadow-xs outline-none placeholder:text-gray-400/80 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all duration-200 input-responsive"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Settings Grid Content */}
      <div className="space-y-6">
        {/* Billing Screen settings */}
        {billingSectionItems.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-1 border-b border-gray-200/60">
              <h2 className="text-[12.5px] font-bold text-gray-750">
                Billing Screen
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {billingSectionItems.map((item) => (
                item.id === 'screen_lock' ? (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 p-4 bg-white border border-gray-200/80 rounded-2xl md:col-span-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 bg-[#7B1125]/5 rounded-xl flex items-center justify-center shrink-0">
                          {item.icon}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-[14px] text-gray-800 tracking-wide">
                            {item.title}
                          </h3>
                          <p className="text-[11.5px] text-gray-400 font-medium leading-normal mt-0.5">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-16">
                      {IDLE_TIMEOUT_OPTIONS.map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            if (minutes === option) return;
                            setIdleTimeout(option);
                            toast.success(`Screen lock set to ${option} min`);
                          }}
                          className={`h-8 px-3 rounded-lg text-[11.5px] font-bold border cursor-pointer transition-colors ${
                            minutes === option
                              ? 'bg-[#7B1125] text-white border-[#7B1125]'
                              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {option} min
                        </button>
                      ))}
                    </div>
                    {!hasPasscode && (
                      <p className="text-[11px] text-amber-700 font-medium pl-16">
                        Set a 4-digit passcode first — lock only runs when a passcode exists.
                      </p>
                    )}
                  </div>
                ) : item.id === 'two-factor-reason' ? (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 p-4 bg-white border border-gray-200/80 rounded-2xl md:col-span-2"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 h-12 bg-[#7B1125]/5 rounded-xl flex items-center justify-center shrink-0">
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-[14px] text-gray-800 tracking-wide">
                          {item.title}
                        </h3>
                        <p className="text-[11.5px] text-gray-500 mt-0.5">
                          {twoFactorSettings.data?.pin_configured
                            ? item.description
                            : 'Ask the main outlet admin to set a 4-digit PIN in the admin panel first.'}
                        </p>
                        {twoFactorSettings.isError && (
                          <p className="mt-1 text-[11px] text-red-600">
                            Could not load 2FA status. Retry before changing it.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {twoFactorSettings.isError ? (
                        <button
                          type="button"
                          onClick={() => void twoFactorSettings.refetch()}
                          className="text-[11px] font-semibold text-[#7B1125]"
                        >
                          Retry
                        </button>
                      ) : (
                        <>
                          <span className="text-[11px] font-semibold text-gray-600">
                            {twoFactorSettings.data?.enabled ? 'Enabled' : 'Disabled'}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(twoFactorSettings.data?.enabled)}
                            disabled={
                              !twoFactorSettings.data?.can_manage ||
                              !twoFactorSettings.data?.pin_configured ||
                              twoFactorSettings.isLoading ||
                              toggleTwoFactor.isPending
                            }
                            onClick={() =>
                              toggleTwoFactor.mutate(!twoFactorSettings.data?.enabled, {
                                onError: (error) => {
                                  const message =
                                    typeof error === 'object' &&
                                    error &&
                                    'response' in error
                                      ? (error as { response?: { data?: { message?: string } } }).response?.data?.message
                                      : undefined;
                                  toast.error(message || 'Could not update 2FA setting');
                                },
                                onSuccess: (result) =>
                                  toast.success(`2FA ${result.enabled ? 'enabled' : 'disabled'}`),
                              })
                            }
                            className={`relative h-6 w-11 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                              twoFactorSettings.data?.enabled ? 'bg-[#7B1125]' : 'bg-gray-300'
                            }`}
                          >
                            <span
                              className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-transform ${
                                twoFactorSettings.data?.enabled ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                <div
                  key={item.id}
                  className="group flex items-center justify-between p-4 bg-white border border-gray-200/80 rounded-2xl transition-all duration-200"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-[#7B1125]/5 rounded-xl flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-[14px] text-gray-800 tracking-wide">
                        {item.title}
                      </h3>
                      <p className="text-[11.5px] text-gray-400 font-medium leading-normal mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#7B1125] transition-colors shrink-0 ml-2" />
                </div>
                )
              ))}
            </div>
          </div>
        )}

        {/* Online/Advance Order settings */}
        {onlineSectionItems.length > 0 && (
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-3 pb-1 border-b border-gray-200/60">
              <h2 className="text-[12.5px] font-bold text-gray-750">
                Online/Advance Order
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {onlineSectionItems.map((item) => (
                <div
                  key={item.id}
                  className="group flex items-center justify-between p-4 bg-white border border-gray-200/80 rounded-2xl transition-all duration-200"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-[#7B1125]/5 rounded-xl flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-[14px] text-gray-800 tracking-wide">
                        {item.title}
                      </h3>
                      <p className="text-[11.5px] text-gray-400 font-medium leading-normal mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#7B1125] transition-colors shrink-0 ml-2" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state search view */}
        {filteredSettings.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 bg-white border border-gray-200 rounded-2xl text-gray-400 shadow-xs">
            <span className="text-[13px] font-bold text-gray-600">No settings found</span>
            <span className="text-[11px] text-gray-400 mt-1">
              Try searching with another keyword or term.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
