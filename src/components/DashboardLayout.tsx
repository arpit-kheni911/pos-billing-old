import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  billingUserLogoutFromStation,
  disconnectStation,
  lockScreen,
} from "../store/slices/authSlice";
import { clearMastersCache } from "../store/slices/mastersSlice";
import { clearSubMastersCache } from "../store/slices/subMasterSlice";
import { prefetchMasterCatalog } from "../store/thunks/prefetchMasterCatalog";
import { clearPersistedQueryCache } from "../services/queryClient";
import { useState, useEffect, type ReactNode } from "react";
import {
  ChevronRight,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Search,
  LogOut,
  Unplug,
  ToggleLeft,
  Radio,
  Monitor,
  FileText,
  PauseCircle,
  Bell,
  Headphones,
  ReceiptText,
  SlidersHorizontal,
  TrendingUp,
  RefreshCw,
  Store,
  Plus,
  Phone,
  Menu,
  Lock,
} from "lucide-react";
import Logo1 from "../assets/images/Rectangle 2.png";
import Logo2 from "../assets/images/Rectangle 1.png";
import { Button } from "./button/Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { HeaderBridgeStatus } from "./HeaderBridgeStatus";
import { RecentDrawer } from "./orders/RecentDrawer";
import { LockScreen } from "./LockScreen";
import { useIdleLock, useIdleTimeoutPreference } from "../hooks/useIdleLock";
import { useKotPrintRelay } from "../hooks/useKotPrintRelay";
import { usePrintResultListener } from "../hooks/usePrintResultListener";
import { useGuestDineinAlerts } from "../hooks/useGuestDineinAlerts";
import { useDashboardShortcuts } from "../hooks/useDashboardShortcuts";
import { useDashboardQuickSearch } from "../hooks/useDashboardQuickSearch";
import { useMenuSocketSync } from "../hooks/useMenuSocketSync";
import { getSocket } from "../services/socket";
import { useOutletId } from "../hooks/useBillingData";
import { useHeldOrders } from "../hooks/useOrders";

// Reusable NavItem component for sidebar
function NavItem({
  icon,
  label,
  isActive,
  hasChevron,
  chevronUp,
  addText,
  isCollapsed,
  shortText,
  hideIconWhenOpen,
  isHeaderStyle,
}: any) {
  const showIcon = icon && (!hideIconWhenOpen || isCollapsed);
  return (
    <div
      className={`flex items-center ${isCollapsed ? "justify-center px-2" : "justify-between px-4"
        } py-2 rounded-lg cursor-pointer transition-colors ${isActive
          ? "bg-[#7B1125] text-white"
          : isHeaderStyle
            ? "text-gray-800 hover:bg-gray-100"
            : "text-gray-700 hover:bg-gray-100"
        } ${isCollapsed ? "mb-1" : ""}`}
      title={isCollapsed ? label : undefined}
    >
      <div
        className={`flex items-center ${isCollapsed ? "justify-center" : showIcon ? "gap-2.5" : ""
          }`}
      >
        {showIcon && icon}
        {isCollapsed && !icon && shortText && (
          <span className="font-bold text-sm text-blue-600">{shortText}</span>
        )}
        {!isCollapsed && (
          <span
            className={
              isHeaderStyle
                ? "font-semibold text-[14px]"
                : "font-medium text-[12.5px]"
            }
          >
            {label}
          </span>
        )}
      </div>
      {!isCollapsed && hasChevron && (
        <ChevronRight
          className={`w-3.5 h-3.5 text-gray-500 transition-transform ${chevronUp ? "rotate-180" : ""
            }`}
        />
      )}
      {!isCollapsed && addText && (
        <span className="text-[11.5px] text-blue-600 font-medium">{addText}</span>
      )}
    </div>
  );
}

// SideNav Section Header
function SectionHeader({
  label,
  isOpen,
  onClick,
  onToggle,
  isCollapsed,
  icon,
  isActive,
}: {
  label: string;
  isOpen: boolean;
  onClick?: () => void;
  onToggle?: () => void;
  isCollapsed: boolean;
  icon?: ReactNode;
  isActive?: boolean;
}) {
  if (isCollapsed)
    return <div className="border-b border-gray-200 my-2 mx-2"></div>;
  return (
    <div
      className={`flex items-center justify-between px-4 py-2 rounded-lg transition-colors ${
        isActive
          ? "bg-[#7B1125] text-white"
          : "text-gray-800 hover:bg-gray-100"
      }`}
    >
      <button
        type="button"
        onClick={onClick}
        className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
      >
        {icon && (
          <span className={isActive ? "text-white" : "text-gray-600"}>
            {icon}
          </span>
        )}
        <span className="font-medium text-[12.5px]">{label}</span>
      </button>
      <button
        type="button"
        aria-label={isOpen ? `Collapse ${label}` : `Expand ${label}`}
        aria-expanded={isOpen}
        onClick={(e) => {
          e.stopPropagation();
          onToggle?.();
        }}
        className={`p-1 rounded-md shrink-0 cursor-pointer ${
          isActive ? "hover:bg-white/15" : "hover:bg-gray-200/80"
        }`}
      >
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${
            isActive ? "text-white" : "text-gray-500"
          } ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
    </div>
  );
}

// SubNavItem
function SubNavItem({ icon, label, isCollapsed, to, action }: any) {
  const content = (isActive = false) => (
    <div
      className={`group flex items-center justify-between ${isCollapsed ? "px-2 ml-0" : "px-4 ml-2"
        } py-1.5 text-[11.5px] rounded-lg cursor-pointer transition-colors ${isActive
          ? "bg-[#7B1125] text-white"
          : "text-gray-600 hover:text-[#7B1125] hover:bg-gray-50"
        }`}
      title={isCollapsed ? label : undefined}
    >
      <div className={`flex items-center ${isCollapsed ? "justify-center w-full" : icon ? "gap-2.5" : ""}`}>
        {icon && (
          <span
            className={
              isActive
                ? "text-white"
                : isCollapsed
                  ? "text-gray-600"
                  : "text-gray-400"
            }
          >
            {icon}
          </span>
        )}
        {!isCollapsed && <span>{label}</span>}
      </div>
      {!isCollapsed && action && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
          {action}
        </div>
      )}
    </div>
  );

  if (to) {
    const url = new URL(to, window.location.origin);
    const pathMatches = location.pathname === url.pathname;
    const searchMatches = url.search ? location.search === url.search : true;
    const isCurrentActive = pathMatches && searchMatches;

    return (
      <NavLink to={to} className="block">
        {content(isCurrentActive)}
      </NavLink>
    );
  }

  return content();
}

function HeaderSearchField({
  placeholder,
  value,
  onChange,
  onSubmit,
  disabled,
  title,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <div className="relative shrink-0" title={title}>
      <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
      <input
        type="text"
        inputMode="numeric"
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onSubmit();
          }
        }}
        className="w-[66px] sm:w-[76px] md:w-[84px] lg:w-[100px] h-8 pl-6 pr-1.5 border border-gray-200 rounded-lg text-[11.5px] text-gray-700 bg-gray-50/50 hover:bg-gray-50/80 focus:bg-white shadow-xs outline-none placeholder:text-gray-400/80 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all duration-200 input-responsive disabled:opacity-60"
      />
    </div>
  );
}

function HeaderNavAction({
  icon,
  label,
  onClick,
  to,
  className = "",
  badge,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  to?: string;
  className?: string;
  badge?: number;
}) {
  const hasCustomWidth = className.includes("w-") || className.includes("flex-1");
  const itemClass =
    `group flex flex-col items-center justify-center gap-0.5 ${hasCustomWidth ? "" : "w-[36px] sm:w-[40px] md:w-[44px] lg:w-[56px]"} shrink-0 py-1 text-gray-500 hover:text-[#7B1125] hover:bg-[#7B1125]/5 rounded-lg transition-all duration-200 cursor-pointer`;
  const showBadge = (badge ?? 0) > 0;
  const badgeText = (badge ?? 0) > 99 ? "99+" : String(badge);

  const inner = (isActive = false) => (
    <div
      title={showBadge ? `${label} (${badge})` : label}
      className={`${itemClass} ${className} ${isActive ? "text-[#7B1125] bg-[#7B1125]/5 font-semibold" : ""}`}
    >
      <span className="relative w-5 h-5 md:w-[18px] md:h-[18px] flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
        {icon}
        {showBadge && (
          <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-amber-500 text-white text-[8px] font-extrabold leading-[14px] text-center shadow-sm">
            {badgeText}
          </span>
        )}
      </span>
      <span className="text-[9.5px] md:text-[8px] lg:text-[9px] font-medium leading-tight text-center w-full truncate px-0.5">
        {label}
      </span>
    </div>
  );

  if (to) {
    return (
      <NavLink to={to} className="shrink-0" onClick={onClick}>
        {({ isActive }) => inner(isActive)}
      </NavLink>
    );
  }

  return (
    <button type="button" onClick={onClick} className="shrink-0">
      {inner()}
    </button>
  );
}

export function DashboardLayout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAppSelector((state) => state.auth.user);
  const isLocked = useAppSelector((state) => state.auth.locked);
  const outletId = useOutletId();

  const { timeoutMs } = useIdleTimeoutPreference();
  useIdleLock(timeoutMs);
  // Join outlet room as soon as dashboard mounts so floor/cart sockets work.
  useEffect(() => {
    if (outletId) getSocket(outletId);
  }, [outletId]);
  // Keep KOT print relay active even while the UI is locked (captain punches still print).
  useKotPrintRelay(Boolean(user));
  // Toast when print jobs fail / expire (success is silent).
  usePrintResultListener(Boolean(user));
  useGuestDineinAlerts(Boolean(user));
  useMenuSocketSync();
  useDashboardShortcuts({ enabled: Boolean(user) && !isLocked });
  const {
    billValue,
    setBillValue,
    kotValue,
    setKotValue,
    busy: searchBusy,
    searchBill,
    searchKot,
  } = useDashboardQuickSearch();

  const [reportsOpen, setReportsOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isMobileHeaderOpen, setIsMobileHeaderOpen] = useState(false);
  const [isRecentDrawerOpen, setIsRecentDrawerOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [disconnectConfirmOpen, setDisconnectConfirmOpen] = useState(false);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const { data: heldOrders = [] } = useHeldOrders();
  const heldCount = heldOrders.length;

  const stationDevice = useAppSelector((s) => s.auth.stationDevice);
  const billerName = user?.email?.split("@")[0] || "biller";
  const stationName = stationDevice?.name || "Station";

  // Close mobile actions and auto-collapse sidebar after any route change
  // so billing pages get full workspace without a manual close.
  useEffect(() => {
    setIsMobileHeaderOpen(false);
    setIsCollapsed(true);
  }, [location.pathname]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setIsCollapsed(true);
      }
    };

    window.addEventListener("resize", handleResize);
    // Prefetch masters/submasters for session restore (same as pos-frontend)
    void dispatch(
      prefetchMasterCatalog({
        outlet_id: user?.outletId || undefined,
      }),
    );
    return () => window.removeEventListener("resize", handleResize);
  }, [dispatch, user?.outletId]);

  const handleNavClick = () => {
    setIsCollapsed(true);
  };

  function requestLogout() {
    setLogoutConfirmOpen(true);
  }

  function requestDisconnectStation() {
    setDisconnectConfirmOpen(true);
  }

  function handleLogout() {
    setAuthActionLoading(true);
    dispatch(clearMastersCache());
    dispatch(clearSubMastersCache());
    void clearPersistedQueryCache();
    void dispatch(billingUserLogoutFromStation()).finally(() => {
      setAuthActionLoading(false);
      setLogoutConfirmOpen(false);
      setIsCollapsed(true);
      navigate("/billing-user-login", { replace: true });
    });
  }

  function handleDisconnectStation() {
    setAuthActionLoading(true);
    dispatch(clearMastersCache());
    dispatch(clearSubMastersCache());
    void clearPersistedQueryCache();
    void dispatch(disconnectStation()).finally(() => {
      setAuthActionLoading(false);
      setDisconnectConfirmOpen(false);
      setIsCollapsed(true);
      navigate("/login-billing-station", { replace: true });
    });
  }

  const canLock = !!user?.has_passcode;

  function handleLock() {
    dispatch(lockScreen());
    setIsCollapsed(true);
  }

  return (
    <div className="flex h-screen bg-[#FBFAFD] overflow-hidden font-sans">
      {/* Backdrop overlay for mobile */}
      {!isCollapsed && (
        <div
          className="fixed inset-0 bg-black/40 z-20 lg:hidden"
          onClick={() => setIsCollapsed(true)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${isCollapsed ? "w-0 border-r-0 overflow-hidden" : "w-[280px]"
          } bg-white border-r border-gray-200 flex flex-col flex-shrink-0 transition-all duration-300 z-30 fixed lg:relative inset-y-0 left-0 ${!isCollapsed ? "shadow-xl lg:shadow-none" : ""
          }`}
      >
        {/* Brand/Logo Area */}
        <div
          className={`h-[64px] flex items-center ${isCollapsed ? "justify-center" : "justify-between px-5"
            } border-b border-gray-100 shrink-0`}
        >
          {!isCollapsed && (
            <div className="flex items-center gap-2">
              <div className="relative flex items-center w-[56px] h-9">
                <img
                  src={Logo1}
                  alt="Brand Logo"
                  className="w-8 h-8 object-contain absolute left-0 z-0 drop-shadow-xs"
                />
                <img
                  src={Logo2}
                  alt="Brand Logo Overlay"
                  className="w-8 h-8 object-contain absolute left-[18px] z-10 drop-shadow-xs"
                />
              </div>
              <div className="flex flex-col justify-center">
                <h2 className="font-serif font-bold text-gray-900 leading-tight text-[15px] tracking-wide">
                  HORECA
                </h2>
                <p className="text-[10px] text-gray-500 font-semibold tracking-wide leading-none mt-0.5">
                  Restaurant & Cafe
                </p>
              </div>
            </div>
          )}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="text-[#7B1125] hover:bg-red-50 p-1 rounded-md transition-colors"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-5 h-5" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation List */}
        <div
          className={`flex-1 overflow-y-auto py-4 ${isCollapsed ? "px-2" : "px-4"
            } space-y-0.5 scrollbar-thin scrollbar-thumb-gray-200`}
        >
          <NavLink to="/dashboard" end className="block" onClick={handleNavClick}>
            {({ isActive }) => (
              <NavItem
                isActive={isActive}
                label="Billing"
                isCollapsed={isCollapsed}
                icon={<ReceiptText className="w-[18px] h-[18px]" />}
              />
            )}
          </NavLink>

          <NavLink
            to="/operations"
            className="block"
            onClick={handleNavClick}>
            {({ isActive }) => (
              <NavItem
                isActive={isActive || location.pathname.startsWith("/operations")}
                label="Operations"
                isCollapsed={isCollapsed}
                icon={<SlidersHorizontal className="w-[18px] h-[18px]" />}
              />
            )}
          </NavLink>

          <SectionHeader
            label="Reports"
            isOpen={reportsOpen}
            isActive={location.pathname === "/reports" || location.pathname.startsWith("/reports/")}
            onClick={() => {
              navigate("/reports");
              handleNavClick();
            }}
            onToggle={() => setReportsOpen((open) => !open)}
            isCollapsed={isCollapsed}
            icon={<TrendingUp className="w-[18px] h-[18px]" />}
          />
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
              reportsOpen && !isCollapsed
                ? "grid-rows-[1fr] opacity-100 mb-2 mt-0.5"
                : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                className="space-y-0.5 max-h-[240px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent pr-1"
                onClick={handleNavClick}
              >
                {[
                  { label: "Category Summary", to: "/reports/category-summary" },
                  { label: "Item Report", to: "/reports/item-summary" },
                  { label: "Sales Summary", to: "/reports/sales-summary" },
                  { label: "Order Summary", to: "/reports/order-summary" },
                  { label: "Revenue Leakage", to: "/reports/revenue-leakage" },
                  { label: "Executive Sales Summary" },
                  { label: "Employee Summary" },
                  { label: "Group Summary" },
                  { label: "Variation Summary" },
                  { label: "Cover Size Summary" },
                  { label: "Tip Summary" },
                  { label: "Counter Summary" },
                  { label: "Locality Wise Summary" },
                  { label: "Captain Wise Summary" }
                ].map((item) => (
                  <SubNavItem
                    key={item.label}
                    isCollapsed={isCollapsed}
                    label={item.label}
                    to={item.to}
                  />
                ))}
              </div>
            </div>
          </div>

          <NavLink to="/operations/live-view" className="block" onClick={handleNavClick}>
            {({ isActive }) => (
              <NavItem
                isActive={isActive}
                label="Live View"
                isCollapsed={isCollapsed}
                icon={<Radio className="w-[18px] h-[18px]" />}
              />
            )}
          </NavLink>

          <NavLink to="/settings" className="block" onClick={handleNavClick}>
            {({ isActive }) => (
              <NavItem
                isActive={isActive}
                label="Settings"
                isCollapsed={isCollapsed}
                icon={<Settings className="w-[18px] h-[18px]" />}
              />
            )}
          </NavLink>

          <NavLink to="/check-updates" className="block" onClick={handleNavClick}>
            {({ isActive }) => (
              <NavItem
                isActive={isActive}
                label="Check Updates"
                isCollapsed={isCollapsed}
                icon={<RefreshCw className="w-[18px] h-[18px]" />}
              />
            )}
          </NavLink>

          <div onClick={requestLogout} className="block cursor-pointer">
            <NavItem
              isCollapsed={isCollapsed}
              label="Logout user"
              icon={<LogOut className="w-[18px] h-[18px]" />}
            />
          </div>
          <div onClick={requestDisconnectStation} className="block cursor-pointer">
            <NavItem
              isCollapsed={isCollapsed}
              label="Disconnect station"
              icon={<Unplug className="w-[18px] h-[18px]" />}
            />
          </div>
        </div>

        {/* Sidebar Footer */}
        {!isCollapsed && (
          <div className="shrink-0 border-t border-gray-200 px-4 py-3 text-[11px] text-gray-500 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">Ref ID : A365753R</span>
              <span className="font-medium">Version : 120.0.1</span>
            </div>
            <div className="border-t border-gray-200 pt-2 text-center font-medium text-gray-600">
              Station : {stationName}
            </div>
            <div className="text-center font-medium text-gray-600">
              Biller Name : {billerName}
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        {/* Top Header */}
        <header className="relative bg-white border-b border-gray-100 shrink-0 shadow-[0_2px_8px_rgba(0,0,0,0.02)] z-20">
          <div className="h-[64px] px-3 sm:px-4 flex items-center justify-between gap-2">
            {/* Left section: Fixed Hamburger + Brand/New Order */}
            <div className="flex items-center gap-2 min-w-0">
              {isCollapsed && (
                <button
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className="text-[#7B1125] hover:bg-[#7B1125]/5 p-1.5 rounded-md transition-colors shrink-0 cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>
              )}

              {/* Brand or title for mobile view */}
              <div className="md:hidden font-serif font-bold text-gray-900 text-[14px] tracking-wide shrink-0">
                HORECA
              </div>

              {/* Desktop/Tablet view of Search and New Order */}
              <div className="hidden md:flex items-center gap-2 min-w-0">
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  className="shrink-0 btn-responsive px-1.5 sm:px-2"
                  title="Create a new order"
                  onClick={() => {
                    handleNavClick();
                    navigate("/dashboard");
                  }}
                >
                  <span className="hidden lg:inline">New Order</span>
                </Button>

                <HeaderSearchField
                  placeholder="Bill No"
                  value={billValue}
                  onChange={setBillValue}
                  onSubmit={() => void searchBill()}
                  disabled={searchBusy === "bill"}
                  title="Search billing number (Enter)"
                />
                <HeaderSearchField
                  placeholder="KOT No."
                  value={kotValue}
                  onChange={setKotValue}
                  onSubmit={() => void searchKot()}
                  disabled={searchBusy === "kot"}
                  title="Search running KOT number (Enter)"
                />
              </div>
            </div>

            {/* Right section — fixed on the right */}
            <div className="flex items-center gap-2 min-w-0">
              {/* Desktop/Tablet Nav Actions */}
              <div className="hidden md:flex items-center gap-1.5 lg:gap-2">
                <div className="flex items-center gap-[1px]">
                  <HeaderBridgeStatus />
                  <HeaderNavAction
                    icon={<ToggleLeft className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Item On/Off"
                    to="/operations/item-on-off"
                    onClick={handleNavClick}
                    className="w-[52px] sm:w-[58px] md:w-[64px] lg:w-[72px] px-2"
                  />
                  <HeaderNavAction
                    icon={<Store className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Store"
                    to="/operations"
                    onClick={handleNavClick}
                  />
                  <HeaderNavAction
                    icon={<Radio className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Live View"
                    to="/operations/live-view"
                    onClick={handleNavClick}
                  />
                  <HeaderNavAction
                    icon={<Monitor className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Orders"
                    to="/operations/orders"
                    onClick={handleNavClick}
                  />
                  <HeaderNavAction
                    icon={<FileText className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Recent"
                    onClick={() => {
                      handleNavClick();
                      setIsRecentDrawerOpen(true);
                    }}
                  />
                  <HeaderNavAction
                    icon={<PauseCircle className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Hold"
                    to="/hold"
                    onClick={handleNavClick}
                    badge={heldCount}
                  />
                  <HeaderNavAction
                    icon={<Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Alerts"
                    onClick={handleNavClick}
                  />
                  <HeaderNavAction
                    icon={<Headphones className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Help"
                    onClick={handleNavClick}
                  />
                  {canLock && (
                    <HeaderNavAction
                      icon={<Lock className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                      label="Lock"
                      onClick={handleLock}
                    />
                  )}
                  <HeaderNavAction
                    icon={<LogOut className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                    label="Logout"
                    onClick={() => {
                      requestLogout();
                      handleNavClick();
                    }}
                  />
                </div>

                <div className="w-px h-6 bg-gray-200 shrink-0" aria-hidden />

                <Button
                  variant="secondary"
                  size="sm"
                  className="btn-responsive shrink-0 px-2 lg:px-3"
                  leftIcon={<Phone className="w-3.5 h-3.5" />}
                  title="Support"
                  onClick={handleNavClick}
                >
                  <span className="hidden lg:inline">Support</span>
                </Button>
              </div>

              {/* Mobile Quick Panel Toggle */}
              <button
                onClick={() => setIsMobileHeaderOpen(!isMobileHeaderOpen)}
                className={`md:hidden flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all duration-200 ${isMobileHeaderOpen
                  ? "bg-[#7B1125] text-white border-[#7B1125] shadow-xs"
                  : "bg-[#FAF0F1] text-[#7B1125] border-[#7B1125]/20 hover:bg-[#FAF0F1]/80"
                  }`}
              >
                <span>Actions</span>
                <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${isMobileHeaderOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>

          {/* Mobile Actions Panel (Slides/Fades down below header) */}
          {isMobileHeaderOpen && (
            <div className="md:hidden absolute top-[64px] left-0 right-0 bg-white border-b border-gray-200 shadow-md px-3 py-2.5 flex flex-col gap-2.5 z-30 transition-all duration-200">
              {/* Row 1: Search Inputs + New Order */}
              <div className="grid grid-cols-[auto_1fr_1fr] gap-2 items-center w-full">
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  className="h-8.5 px-2.5 rounded-lg text-[11px] font-bold"
                  title="Create a new order"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                    navigate("/dashboard");
                  }}
                >
                  <span>New Order</span>
                </Button>
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Bill No"
                    value={billValue}
                    disabled={searchBusy === "bill"}
                    onChange={(e) => setBillValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        setIsMobileHeaderOpen(false);
                        void searchBill();
                      }
                    }}
                    className="w-full h-8.5 pl-6 pr-1.5 border border-gray-200 rounded-lg text-[11px] text-gray-700 bg-gray-50/50 outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all disabled:opacity-60"
                  />
                </div>
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="KOT No."
                    value={kotValue}
                    disabled={searchBusy === "kot"}
                    onChange={(e) => setKotValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        setIsMobileHeaderOpen(false);
                        void searchKot();
                      }
                    }}
                    className="w-full h-8.5 pl-6 pr-1.5 border border-gray-200 rounded-lg text-[11px] text-gray-700 bg-gray-50/50 outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Row 2: Divider */}
              <div className="h-px bg-gray-100" />

              {/* Row 3: Action Icons (Grid layout or neat scrolling wrapper) */}
              <div className="grid grid-cols-5 gap-2">
                <HeaderBridgeStatus mobile />
                <HeaderNavAction
                  icon={<ToggleLeft className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Item On/Off"
                  to="/operations/item-on-off"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
                <HeaderNavAction
                  icon={<Store className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Store"
                  to="/operations"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
                <HeaderNavAction
                  icon={<Radio className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Live View"
                  to="/operations/live-view"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
                <HeaderNavAction
                  icon={<Monitor className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Orders"
                  to="/operations/orders"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
                <HeaderNavAction
                  icon={<FileText className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Recent"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                    setIsRecentDrawerOpen(true);
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
                <HeaderNavAction
                  icon={<PauseCircle className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Hold"
                  to="/hold"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                  badge={heldCount}
                />
                <HeaderNavAction
                  icon={<Bell className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Alerts"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
                <HeaderNavAction
                  icon={<Headphones className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Help"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
                {canLock && (
                  <HeaderNavAction
                    icon={<Lock className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                    label="Lock"
                    onClick={() => {
                      handleLock();
                      setIsMobileHeaderOpen(false);
                    }}
                    className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                  />
                )}
                <HeaderNavAction
                  icon={<LogOut className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Logout"
                  onClick={() => {
                    requestLogout();
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
                <HeaderNavAction
                  icon={<Phone className="w-5 h-5 text-[#7B1125]" strokeWidth={1.75} />}
                  label="Support"
                  onClick={() => {
                    setIsMobileHeaderOpen(false);
                    handleNavClick();
                  }}
                  className="w-full py-1.5 bg-gray-50/50 border border-gray-100/50 rounded-xl"
                />
              </div>
            </div>
          )}
        </header>

        {/* Dashboard Main Content Area */}
        <main className="flex-1 overflow-auto p-3 sm:p-4 md:p-5 relative">
          <Outlet />

          {/* Example of bottom lock info if needed, often positioned sticky or in main content */}
          {/* <div className="absolute bottom-4 left-0 right-0 flex justify-center text-xs text-gray-400 items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
            <span>Secure data • Powered by La Qubical</span>
          </div> */}
        </main>
      </div>
      <RecentDrawer
        isOpen={isRecentDrawerOpen}
        onClose={() => setIsRecentDrawerOpen(false)}
      />
      <ConfirmDialog
        open={logoutConfirmOpen}
        title="Logout user"
        message="Are you sure you want to logout? You will need to sign in again to continue."
        confirmLabel="Logout"
        cancelLabel="Cancel"
        loading={authActionLoading}
        onConfirm={handleLogout}
        onCancel={() => {
          if (!authActionLoading) setLogoutConfirmOpen(false);
        }}
      />
      <ConfirmDialog
        open={disconnectConfirmOpen}
        title="Disconnect station"
        message="Are you sure you want to disconnect this station? You will need to reconnect the station to continue."
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        loading={authActionLoading}
        onConfirm={handleDisconnectStation}
        onCancel={() => {
          if (!authActionLoading) setDisconnectConfirmOpen(false);
        }}
      />
      {isLocked && <LockScreen />}
    </div>
  );
}
