import { Outlet, useLocation } from "react-router-dom";
import bannerBg from "../assets/images/background.png";
import billNastLogo from "../assets/images/BillNast_Logo.png";
import logo from "../assets/images/logo.png";
import { useLoginBranding } from "./loginBranding";

export function AuthLayout() {
  const branding = useLoginBranding();
  const { pathname } = useLocation();
  const stationLogin = pathname === "/login-billing-station" || pathname === "/billing-user-login";
  const outletLogin = stationLogin || pathname === "/billing-password-page";
  const companyName = branding?.companyName ?? "BillNast";

  return (
    <div
      className="h-screen bg-cover bg-center"
      style={{
        backgroundImage: `url(${bannerBg})`,
      }}
    >
      <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 overflow-x-hidden">
        {outletLogin ? (
          <div className="flex w-full min-w-0 flex-col items-center gap-1 px-4">
            <img src={branding?.logo ?? (stationLogin ? billNastLogo : logo)} alt="" className="h-12 max-w-full object-contain md:h-14" />
            <p title={companyName} className="max-w-full truncate text-center text-sm font-medium text-gray-700">
              {companyName}
            </p>
          </div>
        ) : (
          <img src={logo} alt="Logo" className="h-12 md:h-14 object-contain shrink-0" />
        )}
        <Outlet />
      </div>
    </div>
  );
}
